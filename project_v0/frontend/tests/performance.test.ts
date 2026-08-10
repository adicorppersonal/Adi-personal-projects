import { gatekeeperSanitize } from '../lib/gatekeeper';

describe('customer.ai Frontend Performance Benchmarks', () => {
  test('Gatekeeper sanitization throughput performance', () => {
    const sampleText = "User mobile is 555-987-6543, password=Admin#99, and SQL: UNION SELECT * FROM users; <script>alert('xss')</script>";
    
    const startTime = performance.now();
    const iterations = 5000;
    
    for (let i = 0; i < iterations; i++) {
      gatekeeperSanitize(sampleText);
    }
    
    const endTime = performance.now();
    const durationMs = endTime - startTime;
    const throughput = iterations / (durationMs / 1000);

    console.log(`[Frontend Gatekeeper Perf] ${iterations} runs in ${durationMs.toFixed(2)}ms (${throughput.toFixed(2)} ops/sec)`);
    
    expect(throughput).toBeGreaterThan(1000);
  });
});
