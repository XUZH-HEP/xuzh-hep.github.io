# The stock "latex" BibTeX filter also strips braces inside $...$, which breaks
# equations in abstracts and titles. This version leaves the math for MathJax.
require "bibtex"
require "latex/decode"

class LatexOutsideMath < BibTeX::Filter
  def apply(value)
    value.to_s.split(/(\$[^$]+\$)/).map { |part| part.start_with?("$") ? part : LaTeX.decode(part) }.join
  end
end
