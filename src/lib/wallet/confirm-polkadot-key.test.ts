// @vitest-environment node
/**
 * One Polkadot key has several written forms (SS58 prefixes): the link is
 * stored in the prefix-0 form, the wallet shows the form it likes. The
 * account the member picked is found by its key, with the library's own
 * comparison, and the wallet is asked in the form it knows.
 *
 * Runs in Node: jsdom has a second Uint8Array, which the library's checks
 * refuse. A browser has one, like Node.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const connect = vi.hoisted(() => vi.fn());
const sign = vi.hoisted(() => vi.fn());
const nonce = vi.hoisted(() => vi.fn());
const compared = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/auth-endpoints", () => ({ getWalletNonce: nonce, linkWallet: vi.fn() }));
vi.mock("@/lib/wallet/dispatch", () => ({
  connectWallet: connect,
  signWalletChallenge: sign,
  walletTypeFor: (t: string) => (t === "evm" ? "metamask" : t),
}));
// The real comparison, with a look at whether it was needed.
vi.mock("@polkadot/util-crypto/address/eq", async (original) => {
  const real = await original<{ addressEq: (a: string, b: string) => boolean }>();
  return {
    addressEq: (a: string, b: string) => {
      compared(a, b);
      return real.addressEq(a, b);
    },
  };
});

const { signAccountConfirmation, signWithLinkedWallet, WrongWalletError } = await import("@/lib/wallet/confirmFlow");

// Public example addresses from the Polkadot documentation.
const OWN_STORED = "1NthTCKurNHLW52mMa6iA8Gz7UFYW5UnM3yTSpVdGu4Th7h";
const OWN_42 = "5CSbZ7wG456oty4WoiX6a1J88VUbrCXLhrKVJ9q95BsYH4TZ";
const OWN_2 = "CxDDSH8gS7jecsxaRL9Txf8H5kqesLXAEAEgp76Yz632J9M";
const OTHER_0 = "15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5";
const OTHER_42 = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";

const LINKED = { wallet_address: OWN_STORED, chain_slug: "polkadot", chain_type: "polkadot" };

/** The wallet shows these accounts, the first one active. */
function walletShows(...accounts: string[]) {
  connect.mockResolvedValue({
    address: accounts[0],
    accounts: accounts.map((address) => ({ address, name: null })),
    source: "polkadot-js",
  });
}

beforeEach(() => {
  connect.mockReset();
  sign.mockReset().mockResolvedValue({ signature: "0xsig", extra: {} });
  nonce.mockReset().mockResolvedValue({ message: "sign me" });
  compared.mockReset();
});

describe("confirming with a Polkadot wallet", () => {
  it.each([
    ["the stored form", OWN_STORED],
    ["prefix 42", OWN_42],
    ["prefix 2", OWN_2],
  ])("finds the picked account in %s and signs in that form", async (_label, shown) => {
    walletShows(OTHER_42, shown);

    const credential = await signAccountConfirmation("confirm_email_change", LINKED);

    expect(credential).toEqual({ wallet_address: shown, chain_slug: "polkadot", signature: "0xsig" });
    expect(nonce).toHaveBeenCalledWith({
      chain_slug: "polkadot",
      wallet_address: shown,
      purpose: "confirm_email_change",
    });
    expect(sign).toHaveBeenCalledWith(
      "polkadot",
      "polkadot",
      expect.objectContaining({ address: shown, source: "polkadot-js" }),
      "sign me",
    );
  });

  it.each([
    ["the stored form", OTHER_0],
    ["prefix 42", OTHER_42],
  ])("refuses another key in %s before anything is signed", async (_label, shown) => {
    walletShows(shown);

    await expect(signAccountConfirmation("confirm_account_delete", LINKED)).rejects.toBeInstanceOf(WrongWalletError);
    expect(nonce).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("passes over an account it can't read", async () => {
    // One letter changed: the address's own checksum no longer fits.
    walletShows(OWN_42.replace("CSb", "CSc"), OWN_42);

    const credential = await signAccountConfirmation("confirm_email_change", LINKED);

    expect(credential).toMatchObject({ wallet_address: OWN_42 });
  });
});

describe("adding a recovery email with a Polkadot wallet", () => {
  it("signs the ordinary challenge with the picked account, not with the first one", async () => {
    walletShows(OTHER_42, OWN_42);

    const proof = await signWithLinkedWallet(LINKED);

    expect(proof).toEqual({ wallet_address: OWN_42, chain_slug: "polkadot", signature: "0xsig" });
    // No `purpose`: the recovery route takes the ordinary challenge.
    expect(nonce.mock.calls).toEqual([[{ chain_slug: "polkadot", wallet_address: OWN_42 }]]);
    expect(sign.mock.calls[0]?.[2]).toMatchObject({ address: OWN_42 });
  });

  it("refuses another key before anything is signed", async () => {
    walletShows(OTHER_42);

    await expect(signWithLinkedWallet(LINKED)).rejects.toBeInstanceOf(WrongWalletError);
    expect(nonce).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });
});

describe("the comparison is loaded only when it is needed", () => {
  it("not when the wallet shows the stored form", async () => {
    walletShows(OWN_STORED);
    await signAccountConfirmation("confirm_email_change", LINKED);
    expect(compared).not.toHaveBeenCalled();
  });

  it("not on another chain", async () => {
    connect.mockResolvedValue({ address: "0x00000000000000000000000000000000000000bb" });
    await expect(
      signAccountConfirmation("confirm_email_change", {
        wallet_address: "0x00000000000000000000000000000000000000aa",
        chain_slug: "ethereum",
        chain_type: "evm",
      }),
    ).rejects.toBeInstanceOf(WrongWalletError);
    expect(compared).not.toHaveBeenCalled();
  });
});
