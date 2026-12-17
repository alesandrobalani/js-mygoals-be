import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { UserRepository } from '../../domain/repositories/user.repository';
import { UserRole } from '../../domain/entities/user.entity';

export interface MeOutput {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  updatedAt: Date;
}

/** Dados do usuário autenticado, lidos do banco (o token não carrega o nome). */
@Injectable()
export class GetMeUseCase {
  constructor(
    @Inject('UserRepository')
    private readonly userRepository: UserRepository,
  ) {}

  async execute(userId: string): Promise<MeOutput> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      // Token válido de um usuário que não existe mais.
      throw new UnauthorizedException('User not found');
    }
    return { id: user.id, email: user.email, name: user.name, role: user.role, updatedAt: user.updatedAt };
  }
}
