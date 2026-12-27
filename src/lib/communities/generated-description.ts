/** A description the server wrote itself, not a person: it ends "Auto-managed.". */
export function isGeneratedDescription(text: string): boolean {
  return /auto-managed\.?$/iu.test(text.trim());
}
