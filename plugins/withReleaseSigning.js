// Expo config plugin: signs Android release builds with the permanent
// Chillmama release key instead of the debug keystore.
//
// The keystore and its passwords never live in this repo. They're read at
// build time from Gradle properties, normally ~/.gradle/gradle.properties:
//   CHILLMAMA_RELEASE_STORE_FILE, CHILLMAMA_RELEASE_KEY_ALIAS,
//   CHILLMAMA_RELEASE_STORE_PASSWORD, CHILLMAMA_RELEASE_KEY_PASSWORD
// If they're missing (e.g. a fresh machine), release falls back to the debug
// key so the build still works, but that APK can't update one signed with the
// real key, and Google/Facebook sign-in won't accept it.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// chillmama-release-signing';

const SIGNING_CONFIG = `
        release { ${MARKER}
            if (project.hasProperty('CHILLMAMA_RELEASE_STORE_FILE')) {
                storeFile file(CHILLMAMA_RELEASE_STORE_FILE)
                storePassword CHILLMAMA_RELEASE_STORE_PASSWORD
                keyAlias CHILLMAMA_RELEASE_KEY_ALIAS
                keyPassword CHILLMAMA_RELEASE_KEY_PASSWORD
            }
        }`;

function applyReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  const withConfig = gradle.replace(
    /(signingConfigs\s*\{\s*\n\s*debug\s*\{[\s\S]*?\n\s*\})/,
    `$1${SIGNING_CONFIG}`
  );
  if (withConfig === gradle) throw new Error('withReleaseSigning: signingConfigs.debug block not found');

  const releaseBlock = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  const result = withConfig.replace(
    releaseBlock,
    `$1signingConfig project.hasProperty('CHILLMAMA_RELEASE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`
  );
  if (result === withConfig) throw new Error('withReleaseSigning: release signingConfig line not found');
  return result;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.applyReleaseSigning = applyReleaseSigning;
