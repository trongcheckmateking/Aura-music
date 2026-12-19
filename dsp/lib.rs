//! AURA stereo EQ, one isolated WebAssembly instance per AudioWorklet.
//! RBJ filters from https://www.w3.org/TR/audio-eq-cookbook/.
//! Fixed memory, no allocator, clocks or host calls in the rendering path.
use std::f64::consts::PI;
const N: usize = 11;
const CAP: usize = 2048;
const FREQ: [f64; N] = [
    31.25, 62.5, 125., 250., 500., 1000., 2000., 4000., 8000., 16000., 105.,
];

#[derive(Clone, Copy)]
struct Coeff {
    b0: f64,
    b1: f64,
    b2: f64,
    a1: f64,
    a2: f64,
}
const ID: Coeff = Coeff {
    b0: 1.,
    b1: 0.,
    b2: 0.,
    a1: 0.,
    a2: 0.,
};
impl Coeff {
    fn from_gain(i: usize, db: f64, rate: f64) -> Self {
        let w = 2. * PI * (FREQ[i] / rate).min(0.46);
        let (s, c) = w.sin_cos();
        let a = 10_f64.powf(db / 40.);
        let (b0, b1, b2, a0, a1, a2) = if i == 10 {
            let (p, m, k) = (a + 1., a - 1., (2. * a).sqrt() * s);
            (
                a * (p - m * c + k),
                2. * a * (m - p * c),
                a * (p - m * c - k),
                p + m * c + k,
                -2. * (m + p * c),
                p + m * c - k,
            )
        } else {
            let alpha = s / (2. * 1.414);
            (
                1. + alpha * a,
                -2. * c,
                1. - alpha * a,
                1. + alpha / a,
                -2. * c,
                1. - alpha / a,
            )
        };
        Self {
            b0: b0 / a0,
            b1: b1 / a0,
            b2: b2 / a0,
            a1: a1 / a0,
            a2: a2 / a0,
        }
    }
    fn approach(&mut self, target: Coeff, step: f64) {
        self.b0 += (target.b0 - self.b0) * step;
        self.b1 += (target.b1 - self.b1) * step;
        self.b2 += (target.b2 - self.b2) * step;
        self.a1 += (target.a1 - self.a1) * step;
        self.a2 += (target.a2 - self.a2) * step;
    }
    fn power(&self, s: f64, c: f64) -> f64 {
        // Evaluate the response, rotating numerator and denominator by e^jw.
        let energy = |a: f64, b: f64, d: f64| ((a + d) * c + b).powi(2) + ((a - d) * s).powi(2);
        energy(self.b0, self.b1, self.b2) / energy(1., self.a1, self.a2)
    }
}
struct Engine {
    input: [[f32; CAP]; 2],
    gains: [f32; N],
    now: [Coeff; N],
    target: [Coeff; N],
    z: [[[f64; 2]; N]; 2],
    gain: f64,
    goal: f64,
    ramp: usize,
    flat: bool,
    bypass: bool,
}
static mut ENGINE: Engine = Engine {
    input: [[0.; CAP]; 2],
    gains: [0.; N],
    now: [ID; N],
    target: [ID; N],
    z: [[[0.; 2]; N]; 2],
    gain: 1.,
    goal: 1.,
    ramp: 0,
    flat: true,
    bypass: true,
};

// Single-threaded export ABI. The host only writes the two sample buffers and
// gains between calls. No references outlive an exported function.
#[no_mangle]
pub extern "C" fn samples() -> *mut f32 {
    unsafe { (&raw mut ENGINE.input).cast() }
}
#[no_mangle]
pub extern "C" fn levels() -> *mut f32 {
    unsafe { (&raw mut ENGINE.gains).cast() }
}
#[no_mangle]
pub extern "C" fn capacity() -> usize {
    CAP
}
#[no_mangle]
pub extern "C" fn configure(rate: u32, active: u32) -> f32 {
    let e = unsafe { &mut *(&raw mut ENGINE) };
    let rate = rate.clamp(8000, 384000) as f64;
    e.flat = true;
    for i in 0..N {
        let v = e.gains[i];
        let db = if active == 0 || !v.is_finite() {
            0.
        } else {
            v.clamp(if i == 10 { 0. } else { -9. }, 9.) as f64
        };
        e.flat &= db == 0.;
        // At 0 dB a filter's poles cancel its zeros exactly. Preserve these
        // poles while ramping a band in or out to avoid clicks.
        if e.bypass {
            e.now[i] = Coeff::from_gain(i, 0., rate);
        }
        e.target[i] = Coeff::from_gain(i, db, rate);
    }
    let mut peak = 1_f64;
    if !e.flat {
        for b in 0..=240 {
            let hz = if b == 0 {
                0.
            } else {
                16. * 2_f64.powf(b as f64 / 23.)
            };
            if hz >= rate * 0.5 {
                break;
            }
            let (s, c) = (2. * PI * hz / rate).sin_cos();
            let power = e.target.iter().fold(1., |p, f| p * f.power(s, c));
            peak = peak.max(power);
        }
    }
    e.goal = 1. / peak.sqrt();
    e.ramp = (rate * 0.024) as usize;
    if !e.flat {
        e.bypass = false;
    }
    (10. * peak.log10()) as f32
}
#[no_mangle]
pub extern "C" fn process(frames: usize) {
    let e = unsafe { &mut *(&raw mut ENGINE) };
    if e.bypass || frames > CAP {
        return;
    }
    let mut start = 0;
    while start < frames {
        let n = if e.ramp == 0 {
            frames - start
        } else {
            8.min(frames - start).min(e.ramp)
        };
        if e.ramp > 0 {
            let t = n as f64 / e.ramp as f64;
            for i in 0..N {
                e.now[i].approach(e.target[i], t);
            }
            e.gain += (e.goal - e.gain) * t;
            e.ramp -= n;
        }
        for ch in 0..2 {
            for x in &mut e.input[ch][start..start + n] {
                let mut y = *x as f64 * e.gain;
                for (z, c) in e.z[ch].iter_mut().zip(&e.now) {
                    let u = c.b0 * y + z[0];
                    z[0] = c.b1 * y - c.a1 * u + z[1];
                    z[1] = c.b2 * y - c.a2 * u;
                    y = u;
                }
                *x = y.clamp(-1., 1.) as f32;
            }
        }
        start += n;
        if e.ramp == 0 && e.flat {
            e.bypass = true;
            e.z = [[[0.; 2]; N]; 2];
            return;
        }
    }
    // Keep the filter tails out of subnormal arithmetic during long silences.
    for z in e.z.iter_mut().flatten().flatten() {
        if z.abs() < 1.0e-25_f64 {
            *z = 0.;
        }
    }
}
