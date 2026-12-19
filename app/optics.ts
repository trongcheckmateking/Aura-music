// Closed form for a critically damped spring. Use elapsed seconds so the
// response is the same at 60, 90, 120 Hz and after dropped frames.
export function follow(x:number, speed:number, target:number, omega:number, dt:number) {
  const d = x - target, c = speed + omega*d, decay = Math.exp(-omega*dt);
  return {x:target + (d+c*dt)*decay, speed:(speed-omega*c*dt)*decay};
}

export const defaultBounce = .65;

// Exact underdamped oscillator. Units are tab intervals, not pixels. Keep
// velocity when the destination changes, even if the first bounce is mid-air.
export function rebound(x:number, speed:number, target:number, dt:number, amount=defaultBounce, omega=23) {
  if (amount<=0) return follow(x,speed,target,omega,dt);
  const damping = 1 - .6*Math.min(1,amount);
  const decay = omega*damping;
  const ripple = Math.sqrt(omega*omega - decay*decay);
  const envelope = Math.exp(-decay*dt);
  const cos = Math.cos(ripple*dt), sin = Math.sin(ripple*dt)/ripple;
  const d = x-target;
  return {
    x: target + envelope*(d*cos + (speed+decay*d)*sin),
    speed: envelope*(speed*cos - (omega*omega*d + decay*speed)*sin),
  };
}

// The capsule floats free along the rail. On hitting an end, use the excess
// travel to compress it vertically outwards without clipping the highlight.
export function lensShape(position:number, velocity:number, pressure:number, last:number) {
  const center = Math.max(0,Math.min(last,position));
  const wall = Math.tanh(10*(position-center));
  const travel = Math.tanh(velocity/8);
  const stretch = Math.min(.37*Math.abs(travel), 1.9*Math.min(center,last-center));
  const impact = Math.abs(wall);
  const press = Math.max(-.35, Math.min(1,pressure));
  const width = Math.min(1 + 2*Math.min(center,last-center),1 + stretch - .155*impact - .055*press);
  const height = 1 - stretch*.34 + .105*impact + .075*press;
  const shift = Math.sign(wall)*Math.min(.067*impact,Math.max(0,(1-width)/2));
  return {
    x:center+shift, width, height,
    lift:1.5*press + 1.55*Math.abs(travel)*(1-impact),
    shine:Math.tanh(velocity/7 - wall + .38*press),
    energy:Math.min(1,Math.abs(travel)+impact+.72*Math.abs(press))
  };
}

// Shared release pose for buttons and the live preview in material settings.
export function releaseFrames(amount:number) {
  return [
    {scale:".96 .91"},
    {scale:(1+.065*amount)+" "+(1+.13*amount),offset:.32},
    {scale:(1-.018*amount)+" "+(1-.04*amount),offset:.57},
    {scale:(1+.01*amount)+" "+(1+.02*amount),offset:.79},
    {scale:"1"}
  ];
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
