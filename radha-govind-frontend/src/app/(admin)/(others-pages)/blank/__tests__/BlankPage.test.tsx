import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import BlankPage from '../page';

// Mock the PageBreadcrumb component to avoid complex module dependencies
jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true,
    default: ({ pageTitle }: { pageTitle: string }) => <h2>{pageTitle}</h2>,
}));

describe('BlankPage', () => {
    test('renders the page title', () => {
        render(<BlankPage />);
        expect(screen.getByText('Blank Page')).toBeInTheDocument();
    });

    test('renders the card title', () => {
        render(<BlankPage />);
        expect(screen.getByText('Card Title Here')).toBeInTheDocument();
    });

    test('renders description text', () => {
        render(<BlankPage />);
        expect(screen.getByText(/Start putting content on grids/i)).toBeInTheDocument();
    });
});
