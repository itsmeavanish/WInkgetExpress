/**
 * Expo Config Plugin: withMapboxNavigation
 *
 * Adds the Mapbox Navigation SDK (Android) to the Gradle build and ensures the
 * secret Mapbox download token reaches gradle.properties so the Navigation SDK
 * artifacts can be downloaded from api.mapbox.com.
 *
 * IMPORTANT: The Mapbox Maps SDK no longer requires a download token, but the
 * Navigation SDK (com.mapbox.navigation:android) STILL DOES. Without a valid
 * token the build fails with 401/403 from api.mapbox.com/downloads/v2/releases.
 *
 * The @rnmapbox/maps plugin already injects the Mapbox Maven repo; that repo
 * reads `project.properties['MAPBOX_DOWNLOADS_TOKEN']` for credentials. This
 * plugin populates that gradle property from the build environment (EAS secret)
 * and adds the Navigation SDK dependency.
 *
 * Requirements:
 * - MAPBOX_DOWNLOADS_TOKEN must be set as an EAS secret (or env var) with the
 *   "Downloads: Read" scope. Never commit it.
 *
 * Rule #18: config plugin, not manual native edits. Rule #19: no manual patching.
 */
const {
  withAppBuildGradle,
  withGradleProperties,
} = require('expo/config-plugins');

const MAPBOX_NAV_SDK_VERSION = '2.21.0';

function withMapboxNavigation(config) {
  // Step 1: ensure the secret download token is written to gradle.properties so
  // the @rnmapbox/maps Maven repo can authenticate Navigation SDK downloads.
  config = withGradleProperties(config, (mod) => {
    const token = process.env.MAPBOX_DOWNLOADS_TOKEN || '';
    if (!token) {
      console.warn(
        '\n⚠️  withMapboxNavigation: MAPBOX_DOWNLOADS_TOKEN is not set in the build environment.\n' +
          '    The Mapbox Navigation SDK requires a SECRET download token (scope: Downloads: Read).\n' +
          '    Set it as an EAS secret:\n' +
          '      eas secret:create --scope project --name MAPBOX_DOWNLOADS_TOKEN --value "sk.xxxxx"\n' +
          '    The build WILL fail to download the Navigation SDK without it.\n'
      );
    }
    const existing = mod.modResults.find(
      (p) => p.type === 'property' && p.key === 'MAPBOX_DOWNLOADS_TOKEN'
    );
    if (existing) {
      existing.value = token;
    } else {
      mod.modResults.push({
        type: 'property',
        key: 'MAPBOX_DOWNLOADS_TOKEN',
        value: token,
      });
    }
    return mod;
  });

  // Step 2: add the Navigation SDK dependency to app/build.gradle.
  config = withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language === 'groovy') {
      mod.modResults.contents = addNavSdkDependency(mod.modResults.contents);
    }
    return mod;
  });

  return config;
}

function addNavSdkDependency(contents) {
  const depLine = `    implementation "com.mapbox.navigation:android:${MAPBOX_NAV_SDK_VERSION}" // Mapbox Navigation SDK (withMapboxNavigation plugin)`;

  if (contents.includes('com.mapbox.navigation:android')) {
    return contents; // Already present
  }

  const depsRegex = /(dependencies\s*\{)/;
  if (depsRegex.test(contents)) {
    return contents.replace(depsRegex, `$1\n${depLine}`);
  }

  return contents;
}

module.exports = withMapboxNavigation;
