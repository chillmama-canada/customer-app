// Extends app.json. Push notifications use Firebase Cloud Messaging, which
// needs the Firebase project file google-services.json in this folder
// (Firebase console → Project settings → Android app ca.chillmama.customer).
// It's switched on automatically once the file is present; until then the
// app builds without Firebase and reminders show only inside ChillChat.
// After adding the file, regenerate the native project: npx expo prebuild
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const googleServices = path.join(__dirname, 'google-services.json');
  if (!fs.existsSync(googleServices)) return config;
  return {
    ...config,
    android: { ...config.android, googleServicesFile: './google-services.json' },
  };
};
