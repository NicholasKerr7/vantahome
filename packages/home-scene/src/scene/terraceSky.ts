// Illustrative distant scenery for the open-air views. Sample direction in 3D to avoid a panorama seam.
// The atmospheric colours already incorporate the property's daylight, precipitation and cloud cover.
export const terraceSky = `
  uniform float dayAmount;
  uniform float overcast;

  float ridgeHash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  float ridgeNoise(vec2 p) {
    vec2 a = floor(p);
    vec2 d = smoothstep(0.0, 1.0, fract(p));
    return mix(mix(ridgeHash(a), ridgeHash(a+vec2(1,0)), d.x),
               mix(ridgeHash(a+vec2(0,1)), ridgeHash(a+1.0), d.x), d.y);
  }
  float silhouette(vec2 p) {
    return ridgeNoise(p) * 0.62 + ridgeNoise(p * 3.1) * 0.24 +
      ridgeNoise(p * 8.2) * 0.10 + ridgeNoise(p * 28.3) * 0.04;
  }
  vec3 terraceHorizon(vec3 sky, vec3 ray) {
    vec2 bearing = normalize(ray.xz + vec2(0.00001));
    float h = ray.y;
    if (h > 0.04) {
      vec2 p = ray.xz * 2.65 / max(0.08, h);
      float clouds = smoothstep(0.49 - overcast * 0.22, 0.79, silhouette(p));
      vec3 silver = mix(horizon, vec3(1.0, 0.959, 0.862), dayAmount * (1.0 - overcast));
      sky = mix(sky, silver, clouds * 0.8 * smoothstep(0.05, 0.26, h));
      vec2 stars = p * 70.0;
      float point = 1.0 - smoothstep(0.0, 0.19, length(fract(stars) - 0.5));
      sky += vec3(0.49, 0.64, 0.89) * step(0.991, ridgeHash(floor(stars))) * point *
        (1.0 - dayAmount) * (1.0 - overcast) * smoothstep(0.08, 0.34, h);
    }
    if (h > 0.24) return sky;
    float farLine = 0.033 + 0.154 * silhouette(bearing * 5.34 + 7.0);
    float middle = 0.009 + 0.088 * silhouette(bearing * 9.8);
    float grove = -0.024 + 0.042 * silhouette(bearing * 28.9) + 0.009 * ridgeNoise(bearing * 185.0);
    vec3 forest = mix(vec3(0.002, 0.009, 0.015), vec3(0.048, 0.125, 0.082), dayAmount);
    float mist = 0.24 * overcast;
    vec3 haze = mix(horizon, zenith, 0.45);
    vec3 ridge = mix(forest, haze, 0.46 + mist + 0.10 * ridgeNoise(bearing * 30.0));
    sky = mix(sky, ridge, 1.0 - smoothstep(farLine - 0.002, farLine + 0.002, h));
    vec3 foothill = mix(forest, haze, 0.17 + mist + 0.13 * ridgeNoise(bearing * 41.0));
    vec2 village = vec2(dot(bearing, vec2(0.72, 0.91)) * 175.0, h * 137.0);
    float lamps = step(0.91, ridgeHash(floor(village))) *
      (1.0 - smoothstep(0.0, 0.24, length(fract(village) - 0.5)));
    foothill += lamps * vec3(0.97, 0.51, 0.19) * (1.0 - dayAmount) * (1.0 - mist);
    sky = mix(sky, foothill, 1.0 - smoothstep(middle - 0.001, middle + 0.001, h));
    // Distant tree crowns fill the gap between the rendered boundary wall and the hills.
    vec2 treetops = bearing * (52.0 / (0.32 - min(h, 0.05)));
    float crown = ridgeNoise(treetops) * 0.45 + ridgeNoise(treetops * 0.36) * 0.55;
    vec3 canopy = forest * (0.47 + crown * 1.38);
    canopy = mix(canopy, haze, 0.12 * smoothstep(-0.17, 0.016, h) + mist);
    return mix(sky, canopy, 1.0 - smoothstep(grove - 0.001, grove + 0.001, h));
  }
`;
