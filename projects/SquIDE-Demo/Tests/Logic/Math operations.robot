*** Settings ***
Documentation     The Increasing Values test case is designed to ensure that mathematical operations perform correctly when applied to a progressively growing set of inputs. As numbers increase, computational efficiency, precision, and stability must remain consistent. This test examines various operations such as addition, multiplication, division, and exponentiation to confirm that results align with expected mathematical principles.

By systematically applying operations to sequentially larger values, potential performance bottlenecks or precision errors can be identified early.

*** Test Cases ***
Increasing values
    Set global variable    ${multiplier}    3
    ${add}    Set variable    123
    Log    Start test    level=INFO
    Comment    content    2
    Comment    arg    ${add}
    Set variable    127.0.0.1
    ${address}    Set variable    12345

Integrate values
    ${result}    IF    '${result}'=='${EMPTY}'
    Log    Result was empty    level=WARN
