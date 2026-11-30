## Summary

<!-- Describe what changed and why. -->

## Components / Scopes Touched
- [ ] Core 8 (`datetime-range-picker`, `flow-diagram`, `zoom-pan`, `calendar`, `cascader`, `echarts`, `rich-text-editor`, `map`)
- [ ] Industrial (`sfc-monitor`, `data-grid`, `gantt`)
- [ ] shadcn Overlays & Inputs (`command-palette`, `toaster`, `sheet`, `split-pane`, `combobox`)
- [ ] Productivity (`code-editor`, `file-dropzone`)
- [ ] Gateway Delegates / Designer Icons / Build / Styling

## Verification
- [ ] `cd web && npm run typecheck && npm test`
- [ ] `./gradlew test zipModule`
- [ ] Verified on Ignition 8.3 Docker gateway (`make e2e`)
