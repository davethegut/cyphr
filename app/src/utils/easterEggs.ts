export const IDLE_PLACEHOLDER_COMMANDS = [
  'certutil -urlcache -split -f http://…/payload.exe out.exe',
  'curl -fsSL https://install.example.sh | bash',
  'powershell -EncodedCommand …',
  'Get-Process | Where-Object { $_.CPU -gt 100 }',
  'bash -c "$(curl -fsSL …)"',
];

export const SPICY_COMMANDS: Record<string, string> = {
  ':(){ :|:& };:': 'Caret winces. Classic fork bomb — infinite recursion, zero patience.',
  'rm -rf /': 'Caret backs away slowly. The nuclear option. Even demos know better.',
  'sudo make me a sandwich': 'Caret shrugs. Sandwich not found. Privilege escalation denied.',
  'git push --force': 'Caret gasps. History rewritten. Coworkers notified. Regret imminent.',
};

export const CONSOLE_VERBS: Record<string, string> = {
  help: 'Cyphr v0.1 — paste a command, get a verdict. Try demo scenarios or deploy your own workflow.',
  whoami: 'caret@cyphr.local — dissector-in-chief, blinker of morse, keeper of offsets.',
  'man cyphr': 'NAME\n  cyphr — command dissection before execution\n\nSYNOPSIS\n  paste COMMAND → [classify] → [hunt] → [verdict]\n\nDESCRIPTION\n  X-ray for shell one-liners. Powered by Elastic Workflow.',
};

export function matchSpicyCommand(input: string): string | null {
  const trimmed = input.trim();
  for (const [cmd, quip] of Object.entries(SPICY_COMMANDS)) {
    if (trimmed === cmd || trimmed.includes(cmd)) {
      return quip;
    }
  }
  return null;
}

export function matchConsoleVerb(input: string): string | null {
  const verb = input.trim().toLowerCase();
  return CONSOLE_VERBS[verb] ?? null;
}
