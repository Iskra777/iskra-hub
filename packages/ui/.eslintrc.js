module.exports = {
  extends: ["../config/eslint-preset.js", "plugin:react/recommended", "plugin:react-hooks/recommended"],
  parserOptions: {
    ecmaFeatures: { jsx: true },
  },
  settings: {
    react: { version: "detect" },
  },
  rules: {
    // Next.js/новый JSX-рантайм не требует import React в каждом файле
    "react/react-in-jsx-scope": "off",
  },
};
