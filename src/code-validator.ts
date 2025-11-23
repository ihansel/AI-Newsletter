export function validateCodeSyntax(code: string, language: string): { valid: boolean; error?: string } {
  if (language === 'javascript' || language === 'typescript') {
    try {
      // Basic syntax check - try to parse as function
      new Function(code);
      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: error.message };
    }
  }

  // For Python, we'd need to execute in E2B to validate
  return { valid: true };
}

export function scanForDangerousPatterns(code: string): { safe: boolean; issues: string[] } {
  const dangerousPatterns = [
    { pattern: /eval\s*\(/gi, issue: 'Uses eval()' },
    { pattern: /exec\s*\(/gi, issue: 'Uses exec()' },
    { pattern: /require\s*\(\s*['"]child_process['"]/gi, issue: 'Accesses child_process' },
    { pattern: /fs\.(unlink|rmdir|rm|writeFile)/gi, issue: 'File system modifications' },
    { pattern: /process\.env/gi, issue: 'Accesses environment variables' }
  ];

  const issues: string[] = [];

  for (const { pattern, issue } of dangerousPatterns) {
    if (pattern.test(code)) {
      issues.push(issue);
    }
  }

  return {
    safe: issues.length === 0,
    issues
  };
}
