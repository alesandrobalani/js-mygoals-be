import { UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';
import { createTestDataSource, createTestRepositories } from '../../test-utils/test-datasource';
import { PostgreSQLUserRepository } from '../../infrastructure/persistence/postgresql/user.repository';
import { UserEntity } from '../../infrastructure/persistence/postgresql/user.entity';
import { RefreshTokenEntity } from '../../infrastructure/persistence/postgresql/refresh-token.entity';
import { User, UserRole } from '../../domain/entities/user.entity';
import { GetMeUseCase } from './get-me.usecase';

describe('GetMeUseCase', () => {
  let dataSource: DataSource;
  let userRepository: PostgreSQLUserRepository;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
    userRepository = createTestRepositories(dataSource).userRepository;
  });

  afterAll(async () => { await dataSource.destroy(); });

  beforeEach(async () => {
    await dataSource.getRepository(RefreshTokenEntity).clear();
    await dataSource.getRepository(UserEntity).clear();
  });

  it('retorna id, e-mail, nome e papel do usuário, sem o hash da senha', async () => {
    const id = randomUUID();
    await userRepository.create(new User(id, 'me@example.com', 'hash', 'Maria', UserRole.USER, new Date()));

    const result = await new GetMeUseCase(userRepository).execute(id);

    expect(result).toMatchObject({ id, email: 'me@example.com', name: 'Maria', role: UserRole.USER });
    expect(result.updatedAt).toBeInstanceOf(Date);
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('lança 401 quando o usuário do token não existe mais', async () => {
    await expect(new GetMeUseCase(userRepository).execute(randomUUID())).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
