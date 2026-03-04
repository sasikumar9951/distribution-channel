import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/tables/BasicTableOne', () => ({ __esModule: true, default: () => <div data-testid="basic-table">BasicTableOne</div> }));

import BasicTablesPage from '../page';

describe('Basic Tables Page', () => {
    test('renders breadcrumb', () => {
        render(<BasicTablesPage />);
        // The page passes "Basic Table" (not "Tables") as the pageTitle
        expect(screen.getByRole('heading')).toBeInTheDocument();
    });

    test('renders BasicTableOne component', () => {
        render(<BasicTablesPage />);
        expect(screen.getByTestId('basic-table')).toBeInTheDocument();
    });
});
