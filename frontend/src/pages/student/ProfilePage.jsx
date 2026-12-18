import React, { useState } from "react";
import { KeyRound, Save } from "lucide-react";
import { Alert, Button, Card } from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

export default function ProfilePage() {
  const { user, updateLocalUser } = useAuth();

  const [profile, setProfile] = useState({
    full_name: user?.full_name || "",
    target_role: user?.target_role || "Full-Stack Developer",
    experience_level: user?.experience_level || "Junior",
    bio: user?.bio || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileErr("");
    setProfileMsg("");
    if (profile.full_name.trim().length < 2) {
      setProfileErr("Full name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.put("/auth/profile", profile);
      updateLocalUser(res.data.user);
      setProfileMsg("Profile preferences updated.");
    } catch (err) {
      setProfileErr(getErrorMessage(err, "Could not update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwErr("");
    setPwMsg("");
    if (
      pwForm.new_password.length < 8 ||
      !/[A-Za-z]/.test(pwForm.new_password) ||
      !/\d/.test(pwForm.new_password)
    ) {
      setPwErr("New password must be at least 8 characters and include a letter and number.");
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwErr("New passwords do not match.");
      return;
    }

    setSavingPw(true);
    try {
      await api.put("/auth/change-password", {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwMsg("Password changed successfully.");
      setPwForm({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      setPwErr(getErrorMessage(err, "Could not change password."));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Profile &amp; Security Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Keep your target role up to date so AI prompts stay aligned with your goals.
        </p>
      </div>

      <Card title="Candidate Profile" subtitle={`Signed in as ${user?.email}`}>
        {profileErr && (
          <Alert type="error" className="mb-4" onClose={() => setProfileErr("")}>
            {profileErr}
          </Alert>
        )}
        {profileMsg && (
          <Alert type="success" className="mb-4" onClose={() => setProfileMsg("")}>
            {profileMsg}
          </Alert>
        )}
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-base">Full Name</label>
              <input
                value={profile.full_name}
                onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Target Role</label>
              <input
                value={profile.target_role}
                onChange={(e) => setProfile((p) => ({ ...p, target_role: e.target.value }))}
                className="input-base"
              />
            </div>
          </div>

          <div>
            <label className="label-base">Experience Level</label>
            <select
              value={profile.experience_level}
              onChange={(e) => setProfile((p) => ({ ...p, experience_level: e.target.value }))}
              className="input-base sm:max-w-xs"
            >
              <option value="Fresher">Fresher</option>
              <option value="Junior">Junior</option>
              <option value="Mid-Level">Mid-Level</option>
              <option value="Senior">Senior</option>
            </select>
          </div>

          <div>
            <label className="label-base">Short Bio / Focus Areas</label>
            <textarea
              rows={3}
              value={profile.bio}
              onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Tell InterviewMate AI about your stack and target companies..."
              className="input-base"
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingProfile} icon={Save}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Change Password" subtitle="Update your account credentials securely">
        {pwErr && (
          <Alert type="error" className="mb-4" onClose={() => setPwErr("")}>
            {pwErr}
          </Alert>
        )}
        {pwMsg && (
          <Alert type="success" className="mb-4" onClose={() => setPwMsg("")}>
            {pwMsg}
          </Alert>
        )}
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-base">Current Password</label>
              <input
                type="password"
                value={pwForm.current_password}
                onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">New Password</label>
              <input
                type="password"
                value={pwForm.new_password}
                onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Confirm New Password</label>
              <input
                type="password"
                value={pwForm.confirm_password}
                onChange={(e) => setPwForm((p) => ({ ...p, confirm_password: e.target.value }))}
                className="input-base"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="secondary" loading={savingPw} icon={KeyRound}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
