import { defineConfig } from 'orval'

export default defineConfig({
  api: {
    input: '../api/target/openapi.json',
    output: {
      target: 'src/api/generated/api.ts',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        mutator: { path: 'src/api/http.ts', name: 'http' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
})
