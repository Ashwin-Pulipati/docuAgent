from __future__ import annotations


class AppError(Exception):
    status_code = 500

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class InvalidRequestError(AppError):
    status_code = 400


class NotFoundError(AppError):
    status_code = 404


class PayloadTooLargeError(AppError):
    status_code = 413


class MalwareDetectedError(AppError):
    status_code = 400


class StorageError(AppError):
    status_code = 500


class VectorStoreError(AppError):
    status_code = 502


class JobError(AppError):
    status_code = 502


class ScannerUnavailableError(AppError):
    status_code = 503
