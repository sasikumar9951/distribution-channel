import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import ListSearch from '../ListSearch';

describe('ListSearch component', () => {
    test('renders a search input', () => {
        render(<ListSearch value="" onChange={jest.fn()} />);
        expect(screen.getByRole('searchbox')).toBeInTheDocument();
    });

    test('displays value', () => {
        render(<ListSearch value="test query" onChange={jest.fn()} />);
        expect(screen.getByDisplayValue('test query')).toBeInTheDocument();
    });

    test('calls onChange when typing', () => {
        const handleChange = jest.fn();
        render(<ListSearch value="" onChange={handleChange} />);
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'hello' } });
        expect(handleChange).toHaveBeenCalledWith('hello');
    });

    test('shows custom placeholder', () => {
        render(<ListSearch value="" onChange={jest.fn()} placeholder="Find item..." />);
        expect(screen.getByPlaceholderText('Find item...')).toBeInTheDocument();
    });

    test('shows default placeholder', () => {
        render(<ListSearch value="" onChange={jest.fn()} />);
        expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
    });
});
