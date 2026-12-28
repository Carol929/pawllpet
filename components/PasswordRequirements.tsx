'use client'

const rules = [
  { test: (p: string) => p.length >= 8, label: '至少 8 个字符 / At least 8 characters' },
  { test: (p: string) => /[A-Z]/.test(p), label: '至少 1 个大写字母 / At least 1 uppercase letter' },
  { test: (p: string) => /[a-z]/.test(p), label: '至少 1 个小写字母 / At least 1 lowercase letter' },
  { test: (p: string) => /[0-9]/.test(p), label: '至少 1 个数字 / At least 1 number' },
  { test: (p: string) => /[^A-Za-z0-9]/.test(p), label: '至少 1 个特殊字符 / At least 1 special character' },
]

export function passwordMeetsAllRules(password: string) {
  return rules.every((r) => r.test(password))
}

export default function PasswordRequirements({ password }: { password: string }) {
  if (!password) return null

  return (
    <ul className="password-rules">
      {rules.map((rule) => {
        const met = rule.test(password)
        return (
          <li key={rule.label} className={met ? 'met' : undefined}>
            <span aria-hidden="true">{met ? '✓' : '○'}</span>
            {rule.label}
          </li>
        )
      })}
    </ul>
  )
}
