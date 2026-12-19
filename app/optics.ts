// Closed form for a critically damped spring. Use elapsed seconds so the
// response is the same at 60, 90, 120 Hz and after dropped frames.
export function follow(x:number, speed:number, target:number, omega:number, dt:number) {
  const d = x - target, c = speed + omega*d, decay = Math.exp(-omega*dt);
  return {x:target + (d+c*dt)*decay, speed:(speed-omega*c*dt)*decay};
}

// Generate a displacement field for a rounded glass rim. The red and green
// channels encode sample offsets into artwork. Blue stores an independent
// falloff so the magnified edge blends into the frosted middle.
export function rimField(w:number, h:number, radius:number, band:number) {
  const pixels = new Uint8ClampedArray(w*h*4);
  const r = Math.min(w/2,h/2,radius);
  for (let y=0; y<h; y++) {
    const v = y+.5-h/2, b = Math.max(0,Math.abs(v)-h/2+r);
    for (let x=0; x<w; x++) {
      const u = x+.5-w/2, a = Math.max(0,Math.abs(u)-w/2+r);
      const length = Math.hypot(a,b);
      const depth = r-length;
      const i = (y*w+x)*4;
      // The rounded bevel bends the light inward, fading into a flat center.
      const t = length>0 && depth>=0 && depth<band ? 1-depth/band : 0;
      const weight = t ? Math.pow(t,1.6)*125/length : 0;
      pixels[i] = 128 - Math.sign(u)*a*weight;
      pixels[i+1] = 128 - Math.sign(v)*b*weight;
      pixels[i+2] = 255 * t*t*(3 - 2*t);
      pixels[i+3] = 255;
    }
  }
  return pixels;
}
