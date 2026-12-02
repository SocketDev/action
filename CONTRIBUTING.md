# Contributing

Use the Node version in `.node-version` and the pnpm version in `package.json`. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm test
```

If you change the action source or its runtime dependencies, run `pnpm run build` and commit any changes under `dist/`. GitHub Actions runs the committed bundles.
