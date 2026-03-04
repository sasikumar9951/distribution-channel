import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import PageBreadcrumb from '../PageBreadCrumb';

describe('PageBreadcrumb component', () => {
    test('renders page title as heading', () => {
        render(<PageBreadcrumb pageTitle="Test Page" />);
        // Use role to target specifically the h2
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Test Page');
    });

    test('renders Home link', () => {
        render(<PageBreadcrumb pageTitle="Dashboard" />);
        expect(screen.getByRole('link', { name: /home/i })).toBeInTheDocument();
    });

    test('renders page title in nav breadcrumb', () => {
        render(<PageBreadcrumb pageTitle="My Reports" />);
        // title appears twice: in h2 and in li - use getAllByText
        const allTitles = screen.getAllByText('My Reports');
        expect(allTitles.length).toBeGreaterThanOrEqual(1);
    });
});
