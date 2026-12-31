import { defineConfig } from 'orval'

export default defineConfig({
  api: {
    input: {
      target: '../api/target/openapi.json',
      filters: { tags: ['guest-controller', 'guest-shop-controller', 'guest-invoice-controller'] }, // chỉ đường công khai
    },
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
