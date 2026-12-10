import { defineConfig } from "vitest/config";

// Тесты формул калькуляторов: чистые функции из lib/, браузерное окружение не нужно.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    // Расчётный год не должен зависеть от переменной окружения разработчика.
    env: { RATES_YEAR: "" },
  },
});
