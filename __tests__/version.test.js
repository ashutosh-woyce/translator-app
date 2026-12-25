import { readFileSync } from 'fs';
import { APP_VERSION } from '../src/constants/version';

const read = (path: string) => readFileSync(`${__dirname}/../${path}`, 'utf8');

test('every place that states the version agrees', () => {
  expect(JSON.parse(read('package.json')).version).toBe(APP_VERSION);
  expect(read('android/app/build.gradle')).toContain(`versionName "${APP_VERSION}"`);
  const ios = read('ios/VozPuente.xcodeproj/project.pbxproj').match(/MARKETING_VERSION = [^;]+/g);
  expect(new Set(ios)).toEqual(new Set([`MARKETING_VERSION = ${APP_VERSION}`]));
});
