import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import PageBreadcrumb from '../PageBreadCrumb';

describe('PageBreadcrumb component', () => {
    test('renders page title', () => {
        render(<PageBreadcrumb pageTitle="Test Page" />);
        expect(screen.getByText('Test Page')).toBeInTheDocument();
    });

    test('renders Home link', () => {
        render(<PageBreadcrumb pageTitle="Dashboard" />);
        expect(screen.getByText('Home')).toBeInTheDocument();
    });

    test('renders heading with the page title', () => {
        render(<PageBreadcrumb pageTitle="My Reports" />);
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('My Reports');
    });
});
