import { Sandbox } from 'e2b';

export async function executeCodeSafely(
  apiKey: string,
  code: string,
  language: 'python' | 'javascript' = 'javascript',
  timeout: number = 30000
): Promise<{ success: boolean; output: string; error?: string }> {
  let sandbox: Sandbox | null = null;

  try {
    // Create sandbox
    sandbox = await Sandbox.create({
      apiKey,
      template: language === 'python' ? 'base' : 'base'
    });

    // Set resource limits and execute code
    const result = await sandbox.setTimeout(timeout).runCode(code);

    return {
      success: !result.error,
      output: result.stdout || '',
      error: result.stderr
    };

  } catch (error: any) {
    return {
      success: false,
      output: '',
      error: error.message
    };
  } finally {
    // Always cleanup
    if (sandbox) {
      await sandbox.kill();
    }
  }
}
