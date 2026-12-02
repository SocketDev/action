# AGENTS.md

- Use the Node version in `.node-version` and the pnpm version in `package.json`.
- Run `pnpm run check` and `pnpm test` before opening a pull request.
- `action.yml` runs the committed `dist/main.js` and `dist/post.js`. Run `pnpm run build` after changing their source or dependencies and commit the resulting bundles.
- Keep workflow action references pinned to full commit SHAs. Use read-only permissions by default and grant write access only to jobs that need it.
- Use signed commits and Conventional Commit titles.
