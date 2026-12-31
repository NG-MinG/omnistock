---
name: react-best-practices
description: Quy tắc hiệu năng React 19 cho ứng dụng chạy trên trình duyệt - tránh gọi API nối đuôi, giảm gói tải, giảm render thừa, dùng effect đúng chỗ. Dùng khi viết, sửa hoặc review file .tsx, hook, hoặc khi màn hình chậm, giật.
---

# React best practices

> **Omnistock:** skill này lấy từ ngoài, chỉ là kiến thức chung. Khi khác với `CLAUDE.md`, `docs/adr/` hoặc skill `frontend-conventions` thì **làm theo dự án**. Cụ thể: Vite, không SSR, không Server Component, không SWR; gọi API qua TanStack Query. Chỉ tối ưu khi đo thấy chậm; ba nhóm đầu và `rerender-no-inline-components`, `rerender-derived-state-no-effect` thì luôn áp dụng.

> Nguồn: github.com/vercel-labs/agent-skills (`skills/react-best-practices`), commit 18e8440, giấy phép MIT (xem LICENSE). Đã sửa cho Omnistock.

Each rule is one file in `rules/` with a bad and a good example. Read only the ones you need.

## Waterfalls

- [`async-cheap-condition-before-await`](rules/async-cheap-condition-before-await.md): Check cheap sync conditions before awaiting flags or remote values
- [`async-defer-await`](rules/async-defer-await.md): Move await into branches where actually used
- [`async-parallel`](rules/async-parallel.md): Use Promise.all() for independent operations

## Bundle size

- [`bundle-conditional`](rules/bundle-conditional.md): Load modules only when feature is activated
- [`bundle-preload`](rules/bundle-preload.md): Preload on hover/focus for perceived speed

## Browser data and events

- [`client-localstorage-schema`](rules/client-localstorage-schema.md): Version and minimize localStorage data
- [`client-passive-event-listeners`](rules/client-passive-event-listeners.md): Use passive listeners for scroll

## Re-renders

- [`rerender-defer-reads`](rules/rerender-defer-reads.md): Don't subscribe to state only used in callbacks
- [`rerender-memo`](rules/rerender-memo.md): Extract expensive work into memoized components
- [`rerender-memo-with-default-value`](rules/rerender-memo-with-default-value.md): Hoist default non-primitive props
- [`rerender-dependencies`](rules/rerender-dependencies.md): Use primitive dependencies in effects
- [`rerender-derived-state`](rules/rerender-derived-state.md): Subscribe to derived booleans, not raw values
- [`rerender-derived-state-no-effect`](rules/rerender-derived-state-no-effect.md): Derive state during render, not effects
- [`rerender-functional-setstate`](rules/rerender-functional-setstate.md): Use functional setState for stable callbacks
- [`rerender-lazy-state-init`](rules/rerender-lazy-state-init.md): Pass function to useState for expensive values
- [`rerender-simple-expression-in-memo`](rules/rerender-simple-expression-in-memo.md): Avoid memo for simple primitives
- [`rerender-split-combined-hooks`](rules/rerender-split-combined-hooks.md): Split hooks with independent dependencies
- [`rerender-move-effect-to-event`](rules/rerender-move-effect-to-event.md): Put interaction logic in event handlers
- [`rerender-transitions`](rules/rerender-transitions.md): Use startTransition for non-urgent updates
- [`rerender-use-deferred-value`](rules/rerender-use-deferred-value.md): Defer expensive renders to keep input responsive
- [`rerender-use-ref-transient-values`](rules/rerender-use-ref-transient-values.md): Use refs for transient frequent values
- [`rerender-no-inline-components`](rules/rerender-no-inline-components.md): Don't define components inside components

## Rendering

- [`rendering-animate-svg-wrapper`](rules/rendering-animate-svg-wrapper.md): Animate div wrapper, not SVG element
- [`rendering-content-visibility`](rules/rendering-content-visibility.md): Use content-visibility for long lists
- [`rendering-hoist-jsx`](rules/rendering-hoist-jsx.md): Extract static JSX outside components
- [`rendering-svg-precision`](rules/rendering-svg-precision.md): Reduce SVG coordinate precision
- [`rendering-activity`](rules/rendering-activity.md): Use Activity component for show/hide
- [`rendering-conditional-render`](rules/rendering-conditional-render.md): Use ternary, not && for conditionals
- [`rendering-usetransition-loading`](rules/rendering-usetransition-loading.md): Prefer useTransition for loading state

## Advanced

- [`advanced-effect-event-deps`](rules/advanced-effect-event-deps.md): Don't put `useEffectEvent` results in effect deps
- [`advanced-event-handler-refs`](rules/advanced-event-handler-refs.md): Store event handlers in refs
- [`advanced-init-once`](rules/advanced-init-once.md): Initialize app once per app load
- [`advanced-use-latest`](rules/advanced-use-latest.md): useLatest for stable callback refs

## With Vite and TanStack

- Split code by route (`autoCodeSplitting` of the TanStack Router plugin); use `React.lazy` + `Suspense` for heavy parts such as charts.
- `import()` needs a literal path. Keep a map of `() => import('./x')`, never a path built from a variable.
- Start queries in the route `loader` with `queryClient.ensureQueryData` so nested components do not fetch one after another.
- Named imports from libraries are tree-shaken in the production build. Do not add an `index.ts` that re-exports a whole folder of our own code.
- React Compiler is not enabled yet. When it is, drop manual `memo`, `useMemo` and `useCallback` unless a measurement needs them.
