import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import ChartTab from '../ChartTab';

describe('ChartTab component', () => {
    test('renders Monthly, Quarterly, Annually buttons', () => {
        render(<ChartTab />);
        expect(screen.getByText('Monthly')).toBeInTheDocument();
        expect(screen.getByText('Quarterly')).toBeInTheDocument();
        expect(screen.getByText('Annually')).toBeInTheDocument();
    });

    test('Monthly is selected by default', () => {
        render(<ChartTab />);
        expect(screen.getByText('Monthly')).toHaveClass('text-gray-900');
    });

    test('clicking Quarterly selects it', () => {
        render(<ChartTab />);
        fireEvent.click(screen.getByText('Quarterly'));
        expect(screen.getByText('Quarterly')).toHaveClass('text-gray-900');
    });

    test('clicking Annually selects it', () => {
        render(<ChartTab />);
        fireEvent.click(screen.getByText('Annually'));
        expect(screen.getByText('Annually')).toHaveClass('text-gray-900');
    });
});
