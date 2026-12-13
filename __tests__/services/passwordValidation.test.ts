import { validatePassword } from '../../services/passwordValidation';

describe('validatePassword', () => {
  it('accepts a password meeting every rule', () => {
    expect(validatePassword('Chillmama1!')).toBeNull();
  });

  it.each([
    ['Ab1!', 'Password must be 8-16 characters'],
    ['Abcdefgh1!abcdefg', 'Password must be 8-16 characters'],
    ['abcdefg1!', 'Password must include an uppercase letter'],
    ['ABCDEFG1!', 'Password must include a lowercase letter'],
    ['Abcdefgh!', 'Password must include a number'],
  ])('rejects %s', (password, message) => {
    expect(validatePassword(password)).toBe(message);
  });

  it('requires a special character', () => {
    expect(validatePassword('Abcdefg12')).toMatch(/special character/);
  });

  it.each(['Abcdefg1! ', 'Abcdefg1"', 'Abcdéfg1!', 'Abc<def1!'])('rejects disallowed characters in %p', (password) => {
    expect(validatePassword(password)).toMatch(/can only contain/);
  });
});
