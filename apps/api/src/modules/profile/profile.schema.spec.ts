import { updateProfile } from './profile.schema.js';

describe('updateProfile', () => {
  it('normalizes a Brazilian phone and keeps nulls that clear a field', () => {
    expect(
      updateProfile.parse({ phone: '+55 (65) 99999-0000', avatar: null }),
    ).toEqual({ phone: '+5565999990000', avatar: null });
  });

  it('refuses unknown avatars, bad phones, unknown fields and an empty change', () => {
    expect(updateProfile.safeParse({ avatar: 'llama-9' }).success).toBe(false);
    expect(updateProfile.safeParse({ phone: '123' }).success).toBe(false);
    expect(updateProfile.safeParse({ admin: true }).success).toBe(false);
    expect(updateProfile.safeParse({}).success).toBe(false);
    expect(updateProfile.safeParse({ onboarded: false }).success).toBe(false);
  });
});
