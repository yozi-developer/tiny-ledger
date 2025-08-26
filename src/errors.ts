export class CustomError extends Error {
  public readonly code: string
  constructor(message: string, code: string) {
    super(message)
    this.code = code
  }
}

export class InsufficientFundsError extends CustomError {
  constructor(message = "Insufficient funds") {
    super(message, "INSUFFICIENT_FUNDS")
  }
}

export class InvalidPaginationError extends CustomError {
  constructor(message = "Can't specify both after and before") {
    super(message, 'INVALID_PAGINATION')
  }
}
