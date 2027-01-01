/**
 * PrivacySettingsPanel — owner-only "Privacy" tab on /u/[handle].
 * Lifted from the retired /settings/privacy page.
 */

import { PrivacySettingsForm } from "@/components/settings/PrivacySettingsForm";
import { SettingsSectionHeader } from "@/components/settings/SettingsSectionHeader";
import { MentorSettingsSection } from "@/components/settings/profile/MentorSettingsSection";
import { ProfilePrefsSection } from "@/components/settings/profile/ProfilePrefsSection";

export function PrivacySettingsPanel({ profilePostsOn }: { profilePostsOn: boolean }) {
  return (
    <section className="flex flex-col gap-10">
      <section>
        <SettingsSectionHeader
          eyebrow="VISIBILITY"
          title="Who can see what"
          blurb="Who can open your profile, who sees the posts on it, and where you show up."
        />
        <div className="mt-4">
          <ProfilePrefsSection profilePostsOn={profilePostsOn} />
        </div>
      </section>

      {/* Rank Phase 7 (§21.4) — mentor-directory opt-in. Renders
          nothing against a pre-Phase-7 backend (the prefs read carries
          no mentor fields there). */}
      <section>
        <MentorSettingsSection />
      </section>

      <section>
        <SettingsSectionHeader
          eyebrow="HIDE FROM PROFILE"
          title="Per-field privacy"
          blurb="Toggle individual tabs, counts, and fields off your public profile. Saves on tap — no submit button."
        />
        <div className="mt-4">
          <PrivacySettingsForm />
        </div>
      </section>
    </section>
  );
}
