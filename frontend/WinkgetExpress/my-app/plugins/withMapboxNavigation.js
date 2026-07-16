/**
 * Expo Config Plugin: withMapboxNavigation
 *
 * Injects the Mapbox Navigation SDK (Android) native dependencies into the
 * Android Gradle build. This plugin runs at prebuild time (expo prebuild) and
 * modifies the generated android/ project to include:
 *
 * 1. Mapbox Maven repository with download-token auth (for Navigation SDK artifacts)
 * 2. Navigation SDK dependency in app/build.gradle
 * 3. Required Gradle properties
 *
 * Requirements:
 * - MAPBOX_DOWNLOADS_TOKEN must be set as an environment variable (EAS secret)
 *   or in ~/.gradle/gradle.properties as `MAPBOX_DOWNLOADS_TOKEN=sk.xxx`
 * - This plugin works alongside the existing @rnmapbox/maps plugin
 *
 * Rule #18: config plugin, not manual native file edits.
 * Rule #19: no manual patching of generated native files.
 */
const {
  withProjectBuildGradle,
  withAppBuildGradle,
  withGradleProperties,
} = require('expo/config-plugins');

const MAPBOX_NAV_SDK_VERSION = '2.21.0';

function withMapboxNavigation(config) {
  // Step 1: Add Mapbox Maven repository to project-level build.gradle
  config = withProjectBuildGradle(config, (mod) => {
    if (mod.modResults.language === 'groovy') {
      mod.modResults.contents = addMapboxMavenRepo(mod.modResults.contents);
    }
    return mod;
  });

  // Step 2: Add Navigation SDK dependency to app/build.gradle
  config = withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language === 'groovy') {
      mod.modResults.contents = addNavSdkDependency(mod.modResults.contents);
    }
    return mod;
  });

  // Step 3: Add MAPBOX_DOWNLOADS_TOKEN to gradle.properties if not present
  config = withGradleProperties(config, (mod) => {
    const hasToken = mod.modResults.some(
      (p) => p.type === 'property' && p.key === 'MAPBOX_DOWNLOADS_TOKEN'
    );
    if (!hasToken) {
      mod.modResults.push({
        type: 'property',
        key: 'MAPBOX_DOWNLOADS_TOKEN',
        value: '', // Filled from env at build time
      });
    }
    return mod;
  });

  return config;
}

function addMapboxMavenRepo(contents) {
  const repoBlock = `
        // Mapbox Navigation SDK Maven repository (added by withMapboxNavigation plugin)
        maven {
            url 'https://api.mapbox.com/downloads/v2/releases/maven'
            authentication {
                basic(BasicAuthentication)
            }
            credentials {
                username = "mapbox"
                password = project.properties['MAPBOX_DOWNLOADS_TOKEN'] ?: System.getenv('MAPBOX_DOWNLOADS_TOKEN') ?: ""
            }
        }`;

  // Insert into allprojects.repositories if it exists
  if (contents.includes('api.mapbox.com/downloads/v2/releases/maven')) {
    return contents; // Already present
  }

  // Try to add to allprojects { repositories { ... } }
  const allProjectsReposRegex = /(allprojects\s*\{[^}]*repositories\s*\{)/;
  if (allProjectsReposRegex.test(contents)) {
    return contents.replace(allProjectsReposRegex, `$1${repoBlock}`);
  }

  // Fallback: add before the closing of the top-level buildscript or at end
  // In Expo SDK 54, the generated project build.gradle uses a different structure
  // Try adding to the repositories block in allprojects
  if (contents.includes('allprojects {')) {
    return contents.replace(
      /(allprojects\s*\{)/,
      `$1\n    repositories {${repoBlock}\n    }`
    );
  }

  // Last resort: append allprojects block
  contents += `\nallprojects {\n    repositories {${repoBlock}\n    }\n}\n`;
  return contents;
}

function addNavSdkDependency(contents) {
  const depLine = `    implementation "com.mapbox.navigation:android:${MAPBOX_NAV_SDK_VERSION}" // Mapbox Navigation SDK (withMapboxNavigation plugin)`;

  if (contents.includes('com.mapbox.navigation:android')) {
    return contents; // Already present
  }

  // Insert into dependencies block
  const depsRegex = /(dependencies\s*\{)/;
  if (depsRegex.test(contents)) {
    return contents.replace(depsRegex, `$1\n${depLine}`);
  }

  return contents;
}

module.exports = withMapboxNavigation;
