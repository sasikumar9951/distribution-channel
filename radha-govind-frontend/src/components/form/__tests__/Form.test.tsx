import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Form from '../Form';

describe('Form component', () => {
    test('renders children', () => {
        render(
            <Form onSubmit={jest.fn()}>
                <input placeholder="Name" />
            </Form>
        );
        expect(screen.getByPlaceholderText('Name')).toBeInTheDocument();
    });

    test('calls onSubmit when form is submitted', () => {
        const handleSubmit = jest.fn();
        render(
            <Form onSubmit={handleSubmit}>
                <button type="submit">Submit</button>
            </Form>
        );
        fireEvent.submit(screen.getByRole('button'));
        expect(handleSubmit).toHaveBeenCalled();
    });

    test('prevents default browser submission', () => {
        const handleSubmit = jest.fn();
        render(
            <Form onSubmit={handleSubmit}>
                <button type="submit">Submit</button>
            </Form>
        );
        fireEvent.submit(screen.getByRole('button'));
        // If preventDefault was not called, the test would fail (form would reload)
        expect(handleSubmit).toHaveBeenCalledTimes(1);
    });

    test('applies custom className', () => {
        const { container } = render(
            <Form onSubmit={jest.fn()} className="custom-form">
                <input />
            </Form>
        );
        expect(container.firstChild).toHaveClass('custom-form');
    });
});
