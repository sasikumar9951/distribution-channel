import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Pagination from '../Pagination';

describe('Pagination component', () => {
    const defaultProps = { currentPage: 1, totalPages: 5, onPageChange: jest.fn() };

    test('renders Previous and Next buttons', () => {
        render(<Pagination {...defaultProps} />);
        expect(screen.getByText('Previous')).toBeInTheDocument();
        expect(screen.getByText('Next')).toBeInTheDocument();
    });

    test('Previous button is disabled on first page', () => {
        render(<Pagination currentPage={1} totalPages={5} onPageChange={jest.fn()} />);
        expect(screen.getByText('Previous')).toBeDisabled();
    });

    test('Next button is disabled on last page', () => {
        render(<Pagination currentPage={5} totalPages={5} onPageChange={jest.fn()} />);
        expect(screen.getByText('Next')).toBeDisabled();
    });

    test('calls onPageChange with previous page on Previous click', () => {
        const handleChange = jest.fn();
        render(<Pagination currentPage={3} totalPages={5} onPageChange={handleChange} />);
        fireEvent.click(screen.getByText('Previous'));
        expect(handleChange).toHaveBeenCalledWith(2);
    });

    test('calls onPageChange with next page on Next click', () => {
        const handleChange = jest.fn();
        render(<Pagination currentPage={3} totalPages={5} onPageChange={handleChange} />);
        fireEvent.click(screen.getByText('Next'));
        expect(handleChange).toHaveBeenCalledWith(4);
    });

    test('shows ellipsis when current page > 3', () => {
        render(<Pagination currentPage={5} totalPages={10} onPageChange={jest.fn()} />);
        const ellipses = screen.getAllByText('...');
        expect(ellipses.length).toBeGreaterThanOrEqual(1);
    });
});
