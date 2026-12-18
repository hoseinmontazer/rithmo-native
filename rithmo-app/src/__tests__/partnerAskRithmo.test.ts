/**
 * Partner Ask Rithmo source-contract tests.
 * Verifies PartnerHomeScreen reachability, HomeStack registration, Persian-only
 * titles/prompts, and preservation of owner-only navigation boundaries.
 */
export {};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const fs = require('fs');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const path = require('path');

const SRC = path.join(__dirname, '..');

function read(...parts: string[]): string {
  return fs.readFileSync(path.join(SRC, ...parts), 'utf8');
}

describe('Partner Ask Rithmo navigation and UI contract', () => {
  it('registers PartnerAskRithmo on HomeStack pointing to AskRithmoScreen', () => {
    const homeStack = read('navigation', 'stacks', 'HomeStack.tsx');
    expect(homeStack).toContain('name="PartnerAskRithmo"');
    expect(homeStack).toContain('component={AskRithmoScreen}');
    expect(homeStack).toContain("navTitle('PartnerAskRithmo')");

    const types = read('navigation', 'types.ts');
    expect(types).toMatch(/PartnerAskRithmo:\s*\{\s*initialQuestion\?:\s*string\s*\}\s*\|\s*undefined/);
  });

  it('has a Persian-only navigation title for PartnerAskRithmo', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { navTitles } = require('@i18n/strings.fa');
    expect(navTitles.PartnerAskRithmo).toBeTruthy();
    expect(navTitles.PartnerAskRithmo).not.toMatch(/[A-Za-z]/);
  });

  it('PartnerHomeScreen renders Ask Rithmo entry with quick chips in every state before {body}', () => {
    const home = read('screens', 'home', 'PartnerHomeScreen.tsx');
    expect(home).toContain("'PartnerAskRithmo'");
    expect(home).toContain('از ریتمو بپرس');
    expect(home).toContain('رابطه جنسی و چرخه');
    expect(home.indexOf('goToPartnerAsk()')).toBeLessThan(home.lastIndexOf('{body}'));
    // Preserves PartnerGuideEntry placement before {body}.
    expect(home.indexOf('<PartnerGuideEntry />')).toBeLessThan(home.lastIndexOf('{body}'));
  });

  it('AskRithmoScreen adapts prompts and copy for Partner role in Persian only', () => {
    const screen = read('screens', 'insights', 'AskRithmoScreen.tsx');
    expect(screen).toContain('useRole');
    expect(screen).toContain('PARTNER_SUGGESTED_PROMPTS');
    const match = screen.match(/PARTNER_SUGGESTED_PROMPTS = \[([^\]]+)\]/s);
    expect(match).not.toBeNull();
    expect(match![1]).not.toMatch(/[A-Za-z]{3,}/);
  });
});
