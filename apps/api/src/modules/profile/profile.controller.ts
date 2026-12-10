import type { Me } from '@repo/contracts';
import { Body, Controller, Delete, HttpCode, Patch } from '@nestjs/common';
import { UserId } from '../auth/user-id.decorator.js';
import { unauthorized } from '../auth/auth.errors.js';
import { municipalityNotFound } from '../municipalities/municipalities.errors.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import { lastCoordinator } from '../teams/teams.errors.js';
import { ProfileRepository } from './profile.repository.js';
import { updateProfile, type UpdateProfile } from './profile.schema.js';

/** My profile and account; GET /auth/me reads it. Guests too. */
@Controller('me')
export class ProfileController {
  constructor(
    private readonly profile: ProfileRepository,
    private readonly municipalities: MunicipalitiesRepository,
  ) {}

  @Patch('profile')
  async update(
    @UserId() userId: string,
    @Body({ schema: updateProfile }) body: UpdateProfile,
  ): Promise<Me> {
    if (
      body.homeMunicipalityId &&
      !(await this.municipalities.find(body.homeMunicipalityId))
    )
      throw municipalityNotFound();
    await this.profile.update(userId, body);
    const me = await this.profile.find(userId);
    if (!me) throw unauthorized();
    return me;
  }

  @Delete()
  @HttpCode(204)
  async delete(@UserId() userId: string): Promise<void> {
    if ((await this.profile.delete(userId)) === 'last_coordinator')
      throw lastCoordinator();
  }
}
