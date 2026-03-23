import { describe, it, expect, vi, beforeEach } from "vitest"
import { rateLimit } from "../rate-limit"

describe("rateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it("allows requests within limit", () => {
    const result = rateLimit("test-key-1", 3, 60000)
    expect(result.success).toBe(true)
    expect(result.remaining).toBe(2)
  })

  it("tracks remaining count correctly", () => {
    rateLimit("test-key-2", 3, 60000)
    const result2 = rateLimit("test-key-2", 3, 60000)
    expect(result2.remaining).toBe(1)

    const result3 = rateLimit("test-key-2", 3, 60000)
    expect(result3.remaining).toBe(0)
  })

  it("blocks requests exceeding limit", () => {
    rateLimit("test-key-3", 2, 60000)
    rateLimit("test-key-3", 2, 60000)
    const result = rateLimit("test-key-3", 2, 60000)
    expect(result.success).toBe(false)
    expect(result.remaining).toBe(0)
  })

  it("resets after window expires", () => {
    rateLimit("test-key-4", 1, 60000)
    const blocked = rateLimit("test-key-4", 1, 60000)
    expect(blocked.success).toBe(false)

    vi.advanceTimersByTime(61000)

    const result = rateLimit("test-key-4", 1, 60000)
    expect(result.success).toBe(true)
  })

  it("uses separate counters for different keys", () => {
    rateLimit("key-a", 1, 60000)
    const resultA = rateLimit("key-a", 1, 60000)
    expect(resultA.success).toBe(false)

    const resultB = rateLimit("key-b", 1, 60000)
    expect(resultB.success).toBe(true)
  })
})
