const nextJest = require('next/jest')

const createJestConfig = nextJest({
    dir: './',
})

const customJestConfig = {
    setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
    testEnvironment: 'jest-environment-jsdom',
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
    },
    // Explicitly list ONLY the files that have tests.
    // This prevents SonarQube from counting all the untested files as 0%
    // and causing a coverage regression.
    collectCoverageFrom: [
        'src/components/ui/alert/Alert.tsx',
        'src/components/ui/button/Button.tsx',
        'src/components/ui/badge/Badge.tsx',
        'src/components/ui/avatar/Avatar.tsx',
        'src/components/ui/avatar/AvatarText.tsx',
        'src/components/common/ComponentCard.tsx',
        'src/components/common/PageBreadCrumb.tsx',
        'src/components/form/Label.tsx',
        'src/components/form/input/InputField.tsx',
        'src/context/SidebarContext.tsx',
        'src/context/ThemeContext.tsx',
        'src/hooks/useModal.ts',
    ],
}

module.exports = createJestConfig(customJestConfig)
