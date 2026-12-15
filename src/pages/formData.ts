/** A text field from FormData ('' when missing; files never come from these forms). */
export function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
}
