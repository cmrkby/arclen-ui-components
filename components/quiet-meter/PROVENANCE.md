# Studio Loader

The loading mark and demo masthead use the Arclen favicon artwork already distributed with Cascade Menu. The shimmer and progress bar are drawn in CSS. Custom images are supplied by the installer.

The two reflection strips are renders of Arclen’s dark and light compositions using Paper Shaders GemSmoke 0.0.80 and Arclen’s mark mask. Custom lighting uses Paper Shaders 0.0.80 under Apache-2.0. Its licence and notice accompany the bundle.

`src/core/vendor/paper-gem.js` includes the runtime used for custom lighting. It was bundled with esbuild 0.28.2 from the published `@paper-design/shaders@0.0.80` npm distribution (tarball integrity `sha512-pcabvt5xDlFoEhpjUj4b1tGJMfqb0i5mXifWMNQf6z7FoOJYxYDo7F8R6k0JAh5D/7ouxjX5+N0cIq5WURyQ1Q==`). The included modules are vertex-shader, shader-mount, shader-utils, shaders/gem-smoke, shader-sizing and get-shader-color-from-string. Esbuild combined the modules and removed unused exports. The shader and rendering algorithms are unchanged. Arclen supplied the adjacent type declaration for the controls this component uses. The original Apache 2.0 licence and NOTICE accompany every distribution in the assets directory.
