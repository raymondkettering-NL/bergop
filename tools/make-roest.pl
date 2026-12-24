#!/usr/bin/perl
# Maakt de slijtage van de klimbordjes op de landingspagina: roest en krassen, als kleine PNG's
# die naadloos herhalen. Alleen opnieuw draaien als je de slijtage wilt veranderen:
#   perl tools/make-roest.pl
use strict; use warnings; use Compress::Zlib;
my $N = 420;
sub layer { my ($px, $py) = @_; my @g = map { rand } 1 .. $px * $py;
  my $q = sub { my $t = shift; $t * $t * (3 - 2 * $t) };
  return sub { my ($a, $b) = @_; my ($u, $v) = ($a / $N * $px, $b / $N * $py); my ($i, $j) = (int $u, int $v); my ($fu, $fv) = ($q->($u - $i), $q->($v - $j));
    my $G = sub { $g[($_[1] % $py) * $px + $_[0] % $px] };
    return ($G->($i, $j) * (1 - $fu) + $G->($i + 1, $j) * $fu) * (1 - $fv) + ($G->($i, $j + 1) * (1 - $fu) + $G->($i + 1, $j + 1) * $fu) * $fv; }; }
sub chunk { my ($t, $d) = @_; return pack('N', length $d) . $t . $d . pack('N', crc32($t . $d)); }
sub make { my ($file, $seed, $f1, $f2, $cut, $strong, @rgb) = @_;
  srand $seed; my @l = map { [layer($f1 * $_->[0], $f2 * $_->[0]), $_->[1]] } [1, .42], [2, .26], [5, .18], [11, .14];
  # Palet: 0 = doorzichtig, daarna per tint drie sterktes.
  my ($pal, $tr) = ("\0\0\0", "\0"); for my $c (@rgb) { for my $a (.35, .7, 1) { $pal .= pack 'C3', @$c; $tr .= pack 'C', 255 * $a * $strong; } }
  my $raw = ''; for my $y (0 .. $N - 1) { my @row; for my $x (0 .. $N - 1) { my $v = 0; $v += $_->[0]->($x, $y) * $_->[1] for @l;
      my $k = ($v - $cut) * 24; push @row, $k <= .15 ? 0 : 1 + 3 * int(rand @rgb) + ($k < .5 ? 0 : $k < .9 ? 1 : 2); }
    push @row, 0 while @row % 2; $raw .= "\0" . join '', map { chr($row[2 * $_] * 16 + $row[2 * $_ + 1]) } 0 .. @row / 2 - 1; }
  open my $o, '>:raw', $file or die $!;
  print $o "\x89PNG\r\n\x1a\n", chunk('IHDR', pack('NNC5', $N, $N, 4, 3, 0, 0, 0)), chunk('PLTE', $pal), chunk('tRNS', $tr), chunk('IDAT', compress($raw, 9)), chunk('IEND', '');
  close $o; print "$file ", -s $file, "\n"; }
use FindBin; chdir "$FindBin::Bin/.." or die;
make('img/land/roest.png', 77, 17, 17, .505, 1, [98, 50, 21], [118, 60, 25], [134, 72, 32], [148, 84, 40]);
make('img/land/kras.png', 1234, 46, 30, .655, .5, [214, 208, 196], [196, 190, 178]);
