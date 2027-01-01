import { fireEvent, screen } from "@testing-library/react";

/** Tick the box everybody who creates an account has to tick. */
export function tickSignupAgreement(): void {
  const box = screen.getByRole<HTMLInputElement>("checkbox", { name: /^I'm 18 or older, and I agree/ });
  if (!box.checked) fireEvent.click(box);
}
