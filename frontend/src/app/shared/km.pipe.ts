import { Pipe, PipeTransform } from '@angular/core';

/** 5 becomes "5 km away". The server never sends less than 1. */
@Pipe({ name: 'km', standalone: true })
export class KmPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return value === null || value === undefined ? '' : `${value} km away`;
  }
}
