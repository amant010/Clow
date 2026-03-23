import { describe, it, expect } from "vitest"
import { loginSchema, registerSchema } from "../auth"

describe("loginSchema", () => {
  it("accepts valid input", () => {
    const result = loginSchema.safeParse({
      email: "test@example.com",
      password: "password123",
    })
    expect(result.success).toBe(true)
  })

  it("rejects invalid email", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "password123",
    })
    expect(result.success).toBe(false)
  })

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({
      email: "test@example.com",
      password: "",
    })
    expect(result.success).toBe(false)
  })
})

describe("registerSchema", () => {
  const validInput = {
    name: "John Doe",
    email: "john@example.com",
    password: "Password1",
    confirmPassword: "Password1",
    role: "VENDOR" as const,
    company: "Test Corp",
  }

  it("accepts valid input", () => {
    const result = registerSchema.safeParse(validInput)
    expect(result.success).toBe(true)
  })

  it("rejects password shorter than 8 characters", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      password: "Pass1",
      confirmPassword: "Pass1",
    })
    expect(result.success).toBe(false)
  })

  it("rejects password without uppercase", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      password: "password1",
      confirmPassword: "password1",
    })
    expect(result.success).toBe(false)
  })

  it("rejects password without lowercase", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      password: "PASSWORD1",
      confirmPassword: "PASSWORD1",
    })
    expect(result.success).toBe(false)
  })

  it("rejects password without number", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      password: "Passwordx",
      confirmPassword: "Passwordx",
    })
    expect(result.success).toBe(false)
  })

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      password: "Password1",
      confirmPassword: "Password2",
    })
    expect(result.success).toBe(false)
  })

  it("rejects invalid role", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      role: "ADMIN",
    })
    expect(result.success).toBe(false)
  })

  it("rejects short name", () => {
    const result = registerSchema.safeParse({
      ...validInput,
      name: "J",
    })
    expect(result.success).toBe(false)
  })
})
