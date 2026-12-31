import childProcess from 'child_process';
import fs from 'fs';
import { format } from '../../../scripts/format.js';

describe('format', () => {
  let exec;

  beforeEach(() => {
    exec = vi.spyOn(childProcess, 'execFileSync').mockReturnValue('');
    vi.spyOn(fs, 'existsSync').mockReturnValue(true);
    vi.spyOn(fs, 'lstatSync').mockReturnValue({ isFile: () => true });
  });

  function yarnCommands() {
    return exec.mock.calls.filter(([command]) => command === 'yarn').map(([, args]) => args);
  }

  it('preserves the full formatter chain without querying Git by default', () => {
    format();

    expect(exec).toHaveBeenCalledTimes(5);
    expect(yarnCommands()).toEqual([
      ['run', 'sort-translations'],
      ['run', 'eslint-fix'],
      ['run', 'prettier-styles-fix'],
      ['run', 'prettier-icons-fix'],
      ['run', 'stylelint-fix'],
    ]);
  });

  it('routes staged, unstaged and untracked files to their formatters once', () => {
    exec
      .mockReturnValueOnce(
        'src/client/translations/fi.js\0src/styles/file with spaces.scss\0deleted.js\0',
      )
      .mockReturnValueOnce(
        'src/client/translations/fi.js\0src/client/assets/icons/default/icon.svg\0',
      )
      .mockReturnValueOnce(
        'scripts/new\nfile.cjs\0packages/digitransit-component/icon/src/utils/translations.js\0README.md\0static/icon.svg\0other/styles.scss\0',
      );
    vi.spyOn(fs, 'existsSync').mockImplementation(file => !file.endsWith('/deleted.js'));

    format(['--changed']);

    expect(exec.mock.calls.slice(0, 3).map(([, args]) => args)).toEqual([
      ['diff', '--name-only', '--diff-filter=ACMR', '-z'],
      ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'],
      ['ls-files', '--others', '--exclude-standard', '-z'],
    ]);
    expect(yarnCommands()).toEqual([
      [
        'run',
        'sort-translations',
        './src/client/translations/fi.js',
        './packages/digitransit-component/icon/src/utils/translations.js',
      ],
      [
        'exec',
        'eslint',
        '--fix',
        '--',
        './src/client/translations/fi.js',
        './scripts/new\nfile.cjs',
        './packages/digitransit-component/icon/src/utils/translations.js',
      ],
      [
        'exec',
        'prettier',
        '--write',
        '--list-different',
        '--',
        './src/styles/file with spaces.scss',
      ],
      [
        'exec',
        'prettier',
        '--write',
        '--list-different',
        '--',
        './src/client/assets/icons/default/icon.svg',
      ],
      ['exec', 'stylelint', '--fix', '--', './src/styles/file with spaces.scss'],
    ]);
  });

  it.each(['', 'README.md\0'])('does not fall back to repository-wide formatting for %j', files => {
    exec.mockReturnValue(files);

    format(['--changed']);

    expect(yarnCommands()).toEqual([]);
  });

  it('stops without formatting when Git fails', () => {
    exec.mockImplementation(() => {
      throw new Error('Git failed');
    });

    expect(() => format(['--changed'])).toThrow('Git failed');
    expect(yarnCommands()).toEqual([]);
  });

  it('stops the chain when a formatter fails', () => {
    exec.mockImplementation(() => {
      throw new Error('Formatter failed');
    });

    expect(() => format()).toThrow('Formatter failed');
    expect(yarnCommands()).toEqual([['run', 'sort-translations']]);
  });

  it('rejects unknown flags before running any commands', () => {
    expect(() => format(['--changes'])).toThrow('Usage: yarn format [--changed]');
    expect(exec).not.toHaveBeenCalled();
  });
});
