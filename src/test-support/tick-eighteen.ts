import { fireEvent, screen } from "@testing-library/react";

/** Tick "I'm 18 or older.", as everybody who creates an account has to. */
export function tickEighteen(): void {
  const box = screen.getByRole<HTMLInputElement>("checkbox", { name: "I'm 18 or older." });
  if (!box.checked) fireEvent.click(box);
}
