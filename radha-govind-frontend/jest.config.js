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
    // Only collect coverage from files that have tests.
    collectCoverageFrom: [
        // --- UI components ---
        'src/components/ui/alert/Alert.tsx',
        'src/components/ui/button/Button.tsx',
        'src/components/ui/badge/Badge.tsx',
        'src/components/ui/avatar/Avatar.tsx',
        'src/components/ui/avatar/AvatarText.tsx',
        'src/components/ui/loader/Loader.tsx',
        'src/components/ui/dropdown/Dropdown.tsx',
        'src/components/ui/dropdown/DropdownItem.tsx',
        'src/components/ui/table/index.tsx',
        'src/components/ui/modal/index.tsx',
        // --- Common components ---
        'src/components/common/ComponentCard.tsx',
        'src/components/common/PageBreadCrumb.tsx',
        'src/components/common/ThemeToggleButton.tsx',
        'src/components/common/ThemeTogglerTwo.tsx',
        'src/components/common/ListSearch.tsx',
        'src/components/common/ChartTab.tsx',
        // --- Form components ---
        'src/components/form/Label.tsx',
        'src/components/form/Select.tsx',
        'src/components/form/Form.tsx',
        'src/components/form/input/InputField.tsx',
        'src/components/form/input/TextArea.tsx',
        'src/components/form/input/Checkbox.tsx',
        'src/components/form/input/Radio.tsx',
        'src/components/form/input/RadioSm.tsx',
        'src/components/form/input/FileInput.tsx',
        'src/components/form/switch/Switch.tsx',
        // --- Table components ---
        'src/components/tables/Pagination.tsx',
        // --- Header components ---
        'src/components/header/UserDropdown.tsx',
        // --- Context ---
        'src/context/SidebarContext.tsx',
        'src/context/ThemeContext.tsx',
        // --- Hooks ---
        'src/hooks/useModal.ts',
        'src/hooks/useGoBack.ts',
        // --- Pages ---
        'src/app/(admin)/(others-pages)/blank/page.tsx',
        'src/app/(admin)/transport-management/page.tsx',
        'src/app/(admin)/party-section/page.tsx',
        'src/app/(admin)/page.tsx',
        'src/app/(admin)/quotation/page.tsx',
        'src/app/(admin)/mail-monitoring/page.tsx',
        'src/app/(admin)/saved-routes/page.tsx',
        'src/app/(full-width-pages)/(auth)/signin/page.tsx',
    ],
}

module.exports = createJestConfig(customJestConfig)
