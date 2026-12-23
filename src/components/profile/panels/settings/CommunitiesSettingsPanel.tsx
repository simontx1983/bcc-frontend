/**
 * CommunitiesSettingsPanel — owner-only "Communities" tab.
 *
 * Lifted from the retired /settings/communities page. NFT-gated holder
 * communities (§4.7.1): joined / eligible / opted-out buckets plus the
 * auto-join preference; then delegator communities (§4.7.8), the same three
 * buckets with no auto-join. Distinct from the public "Groups" tab, which
 * lists the groups this member already belongs to.
 */

import { CommunitiesList } from "@/components/settings/CommunitiesList";
import { DelegatorCommunitiesList } from "@/components/settings/DelegatorCommunitiesList";
import { SettingsSectionHeader } from "@/components/settings/SettingsSectionHeader";

export function CommunitiesSettingsPanel() {
  return (
    <section>
      <SettingsSectionHeader
        eyebrow="COMMUNITY ACCESS"
        title="NFT-gated communities"
        blurb="Communities you can unlock by holding the right NFT. Eligibility re-checks at join time, so an empty wallet can't slip through."
      />
      <div className="mt-6">
        <CommunitiesList />
      </div>

      <div className="mt-12">
        <SettingsSectionHeader
          eyebrow="DELEGATOR ACCESS"
          title="Delegator communities"
          blurb="Communities for validators you delegate to from a linked wallet. Joining checks your delegation again, so a stale balance can't slip through."
        />
        <div className="mt-6">
          <DelegatorCommunitiesList />
        </div>
      </div>
    </section>
  );
}
