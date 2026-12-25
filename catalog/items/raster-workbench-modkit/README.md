## Modkit Contents

**Raster Workbench** gives mod authors and indie developers a clean, permissive foundation for isometric grid maps rendered with ordered Bayer and blue-noise risograph dither shaders.

- **240 Modular Elevation Tiles** (orthogonal 2:1 projection, 64×64 base footprint)
- **GLSL 330 / WebGL2 Shader Passes** for crisp stepped-terrace edge detection and palette quantization
- **JSON Map Schema** validated against strict path-traversal rules before mod loading

```glsl
// Ordered Bayer 4x4 threshold for tactile print-style surface dithering
float bayerDither(vec2 fragCoord, float luminance) {
  int x = int(mod(fragCoord.x, 4.0));
  int y = int(mod(fragCoord.y, 4.0));
  return step(bayerMatrix[y * 4 + x], luminance);
}
```
